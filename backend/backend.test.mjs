import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BackendError, execute } from './execute.mjs';

const analysisId = '2f9674da-d3cc-4bd6-b4c1-2952ca010eda';
const report = { id: analysisId, job_title: 'RN', resume_id: analysisId };
const sections = [{ title: 'Role', original: 'RN', improved: 'Registered nurse' }];
const identity = { id: 'verified' };

function run(op, input, host = () => assert.fail('Unexpected service call')) {
  return execute({ op, input }, host, AbortSignal.timeout(10000));
}

test('health runs without external services', async () => {
  assert.equal((await run('health')).status, 'healthy');
});

test('auth rejects bad input and strips untrusted fields before dispatch', async () => {
  await assert.rejects(run('auth', { action: 'login' }), { status: 400 });
  await assert.rejects(run('auth', { action: 'admin' }), { status: 400 });
  await assert.rejects(run('auth', { action: 'password', password: 'abc' }), { status: 400 });
  const credentials = { action: 'login', email: 'test@example.org', password: 'example\nሰላም' };
  const result = await run('auth', { ...credentials, role: 'admin' }, (kind, data) => {
    assert.equal(kind, 'auth');
    assert.deepEqual(data, credentials);
    return { success: true };
  });
  assert.deepEqual(result, { success: true });
});

test('identity is required before any database operation', async () => {
  await assert.rejects(run('history', { user_id: 'forged' }, kind => {
    assert.equal(kind, 'identity');
    return null;
  }), { status: 401 });
  await assert.rejects(run('metadata', { analysisId: 'invalid' }, () => identity), { status: 400 });
  await assert.rejects(run('metadata', { analysisId }, (kind, data) => {
    if (kind === 'identity') return identity;
    assert.equal(data.table, 'analyses');
    assert.equal(data.id, analysisId);
    return [];
  }), { status: 404 });
});

test('analysis transports a large resume and stores both report formats', async () => {
  const resume = 'አበበ'.repeat(20000);
  const calls = [];
  const result = await run('analyze', { size: 100, jobDescription: 'Care for patients' }, (kind, data) => {
    calls.push(kind);
    switch (kind) {
      case 'identity': return identity;
      case 'limit': return null;
      case 'parse': return { text: resume };
      case 'analyze':
        assert.ok(data.includes(resume));
        return { overall_score: 86, present_skills: [{ name: 'Triage' }] };
      case 'upload': return { name: 'rn.pdf', path: 'owner/rn.pdf' };
      case 'save':
        if (data.table === 'resumes') return { id: analysisId };
        assert.equal(data.table, 'analyses');
        return data.values;
      default: assert.fail(kind);
    }
  });
  assert.deepEqual(calls, ['identity', 'limit', 'parse', 'analyze', 'upload', 'save', 'save']);
  assert.equal(result.match_score, 86);
  assert.equal(result.resume_id, analysisId);
  assert.deepEqual(result.analysis_result.extractedSkills, ['Triage']);
  assert.equal(result.enhanced_analysis.overall_score, 86);
});

test('a rejected generation cannot upload a resume', async () => {
  await assert.rejects(run('analyze', { size: 42, jobDescription: 'RN' }, kind => {
    if (kind === 'identity') return identity;
    if (kind === 'limit') return null;
    if (kind === 'parse') return { text: 'Resume goes here' };
    assert.equal(kind, 'analyze');
    throw new BackendError(503, 'Offline');
  }), { status: 503, message: 'Offline' });
});

function workspace() {
  const tables = {
    analyses: [report],
    resumes: [{ parsed_text: 'Emergency nurse' }],
    analysis_chat_sessions: [],
    analysis_chat_messages: [],
    analysis_coach_profiles: [],
    analysis_rewrite_versions: [],
    analysis_application_packages: [],
  };
  function host(kind, data) {
    switch (kind) {
      case 'identity': return identity;
      case 'limit': return null;
      case 'read': return tables[data.table].slice(0, data.limit);
      case 'save': {
        const row = { id: analysisId, ...data.values, version_number: data.version ?? data.values.version_number };
        tables[data.table].unshift(row);
        return row;
      }
      case 'rewrite': return { sections };
      case 'chat':
        assert.match(data, /Emergency nurse/);
        assert.match(data, /Patient care/);
        return 'Describe the size of your ward.';
      case 'package': return { package_name: 'Nursing', recruiter_pitch: 'Pitch' };
      default: assert.fail(kind);
    }
  }
  return { host, tables };
}

test('coach saves intake, uses it in chat, and versions application packages', async () => {
  const { host } = workspace();
  const chat = input => run('chat', { analysisId, ...input }, host);
  assert.equal((await chat({ action: 'regenerate' })).requiresClarification, true);
  const profile = { focusArea: 'Patient care', tone: 'Direct', targetSeniority: 'Senior' };
  const saved = await chat({ action: 'save_profile', profile });
  assert.equal(saved.coachProfile.target_role, 'RN');
  const response = await chat({ action: 'chat', message: 'How do I improve?' });
  assert.equal(response.assistant.content, 'Describe the size of your ward.');
  assert.equal(response.messages.length, 3);
  assert.equal((await chat({ action: 'regenerate' })).latestVersion.version_number, 1);
  await chat({ action: 'generate_package' });
  const result = await chat({ action: 'generate_package' });
  assert.equal(result.latestPackage.version_number, 2);
  assert.equal(result.latestPackage.content.recruiter_pitch, 'Pitch');
});

test('a competing rewrite insert retries against the current version', async () => {
  const { host, tables } = workspace();
  const result = await run('rewrite', { analysisId }, (kind, data) => {
    if (kind === 'save' && data.version === 1) {
      tables.analysis_rewrite_versions.push({ version_number: 1 });
      throw new BackendError(409, 'Conflict');
    }
    return host(kind, data);
  });
  assert.equal(result.version_number, 2);
  assert.deepEqual(result.sections, sections);
  assert.deepEqual(await run('rewrite', { analysisId }, host), result);
});

test('legacy sections are reused without regenerating', async () => {
  const { host, tables } = workspace();
  tables.analyses = [{ ...report, improved_sections: { sections } }];
  const workspaceView = await run('workspace', { analysisId }, host);
  assert.deepEqual(workspaceView.versions[0].sections, sections);
  const result = await run('rewrite', { analysisId }, (kind, data) => {
    assert.notEqual(kind, 'rewrite');
    return host(kind, data);
  });
  assert.deepEqual(result.sections, sections);
});
