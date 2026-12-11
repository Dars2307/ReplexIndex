import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsAiSearchClarification } from './ai-search-policy.ts';
import { aiSearchSummary } from '../src/lib/ai-search-summary.ts';

process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = 'local-test-placeholder';
delete process.env.SUPABASE_URL;
delete process.env.VITE_SUPABASE_URL;
delete process.env.SUPABASE_SECRET_KEY;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const { smartSearch } = await import('./ai.ts');

const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'Content-Type':'application/json'}});
const model = (value: unknown) => json({candidates: [{content: {parts: [{text: JSON.stringify(value)}]}}]});

test('AI clarifies vague searches without blocking benign context or ordinary developer terms', () => {
  for (const prompt of ['A bomb repo', 'A BOMB repository', 'a ｂｏｍｂ codebase', 'bombs on GitHub']) {
    assert.equal(needsAiSearchClarification(prompt), true);
  }
  for (const prompt of ['an open-source Minesweeper-style puzzle game', 'bomb sprite assets for a puzzle game', 'a bath bomb shop made in React', 'compression bomb prevention for uploads', 'an accessible React table', 'GitHub workflow monitoring']) {
    assert.equal(needsAiSearchClarification(prompt), false);
  }
});

test('the reported ambiguous request never calls GitHub or the model', async (t) => {
  const fetch = t.mock.method(globalThis,'fetch',async () => { throw new Error('Unexpected external request'); });
  const result = await smartSearch('A bomb repo','');
  assert.ok(result.clarification);
  assert.deepEqual(result.queries,[]);
  assert.deepEqual(result.results,[]);
  assert.equal(fetch.mock.callCount(),0);
});

test('planner clarification cannot trigger repository lookups or echo the model output', async (t) => {
  const fetch = t.mock.method(globalThis,'fetch',async (input: string | URL | Request) => {
    assert.match(String(input),/^https:\/\/generativelanguage\.googleapis\.com\//);
    return model({action:'clarify',interpretation:'not user-facing',knownRepositories:['example/irrelevant'],searches:[{keywords:'unused'}]});
  });
  const result = await smartSearch('a lab tool with uncertain intent','');
  assert.ok(result.clarification);
  assert.notEqual(result.interpretation,'not user-facing');
  assert.equal(fetch.mock.callCount(),1);
});

test('unsafe or ambiguous model expansions do not become GitHub queries', async (t) => {
  const fetch = t.mock.method(globalThis,'fetch',async (input: string | URL | Request) => {
    assert.match(String(input),/^https:\/\/generativelanguage\.googleapis\.com\//);
    return model({action:'search',interpretation:'irrelevant',knownRepositories:['example/irrelevant'],searches:[{keywords:'bomb repository'}]});
  });
  const result = await smartSearch('a harmless repository with useful documentation','');
  assert.ok(result.clarification);
  assert.equal(fetch.mock.callCount(),1);
});

test('plain-English search counts unique actual ratings and ignores results outside the rating pool', async (t) => {
  const candidate = (i: number) => ({
    id:i,full_name:'example/docs'+i, name:'docs'+i,
    owner:{login:'example',avatar_url:''},private:false,visibility:'public',
    description:'A library for documentation',topics:['docs'],language:'TypeScript',
    stargazers_count:42,pushed_at:'2026-10-08T12:00:00Z',html_url:'https://github.com/example/docs'+i,
  });
  let plans = 0;
  t.mock.method(globalThis,'fetch',async (input: string | URL | Request) => {
    const url=new URL(String(input));
    if (url.hostname === 'generativelanguage.googleapis.com') {
      if (plans++ === 0) return model({
        action:'search',interpretation:'Documentation libraries',
        searches:[{keywords:'documentation libraries'}, {keywords:'documentation toolkit'}],
      });
      return model({results:[
        {fullName:'example/docs1',verdict:'match',score:95,why:'Documentation library.'},
        {fullName:'EXAMPLE/docs1',verdict:'match',score:89,why:'Duplicate.'},
        {fullName:'example/docs2',verdict:'no',score:44,why:'Not an exact fit.'},
        {fullName:'example/docs17',verdict:'match',score:100,why:'Outside the pool.'},
        {fullName:'other/invented',verdict:'match',score:100,why:'Invented.'},
      ]});
    }
    assert.equal(url.hostname,'api.github.com');
    const start=url.searchParams.get('q')?.includes('toolkit') ? 11 : 1;
    return json({total_count:12,items:Array.from({length:12},(_,i)=>candidate(start+i))});
  });
  const result = await smartSearch('documentation libraries for a new client site','');
  assert.equal(result.considered,16);
  assert.equal(result.rated,2);
  assert.equal(result.confirmedSuggestions,0);
  assert.deepEqual(result.results.map((r)=>r.repository.fullName),['example/docs1']);
});

test('result labels separate found, rated and matched counts and never call raw results rated',()=>{
  assert.equal(aiSearchSummary({considered:16,rated:16,strong:10,verified:true}),'AI rated 16 GitHub repos · 10 strong matches');
  assert.equal(aiSearchSummary({considered:16,rated:2,strong:1,verified:true}),'16 GitHub repos found · AI rated 2 · 1 strong match');
  assert.equal(aiSearchSummary({considered:6,rated:0,strong:0,verified:false}),'6 GitHub repos found · Not rated');
  assert.equal(aiSearchSummary({considered:0,rated:0,strong:0,verified:true}),'0 GitHub repos found');
});