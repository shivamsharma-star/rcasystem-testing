import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonFromAiText } from '../src/lib/ai/grok';
import {
  buildStudioKnowledgeIndex,
  retrieveRelevantChunks,
  synthesizeRagFallbackReply,
} from '../src/lib/ai/rag';
import {
  SEED_ARTWORKS,
  SEED_CUSTOM_CATEGORIES,
  SEED_GROUPS,
  SEED_JOURNAL,
  SEED_SITE_SETTINGS,
  SEED_THEMES,
  SEED_WORKSHOP_CONFIG,
  SEED_WORKSHOP_EVENTS,
} from '../src/data/seed';

test('extractJsonFromAiText parses raw JSON, fenced JSON, and mixed prose', () => {
  assert.deepEqual(extractJsonFromAiText<{ a: number }>('{"a":1}'), { a: 1 });
  assert.deepEqual(
    extractJsonFromAiText<{ ok: boolean }>('```json\n{"ok": true}\n```'),
    { ok: true }
  );
  assert.deepEqual(
    extractJsonFromAiText<{ reply: string }>('Here is the result:\n{"reply": "hello"}\nThanks!'),
    { reply: 'hello' }
  );
  assert.equal(extractJsonFromAiText('no json here'), null);
});

test('RAG knowledge index retrieves relevant chunks for custom English & Hinglish questions', () => {
  const chunks = buildStudioKnowledgeIndex({
    groups: SEED_GROUPS,
    themes: SEED_THEMES,
    artworks: SEED_ARTWORKS,
    customCategories: SEED_CUSTOM_CATEGORIES,
    workshops: { config: SEED_WORKSHOP_CONFIG, events: SEED_WORKSHOP_EVENTS },
    journal: SEED_JOURNAL,
    settings: SEED_SITE_SETTINGS,
  });

  assert.ok(chunks.length > 10);

  // Hinglish workshop question
  const wsResult = retrieveRelevantChunks('workshop ki fee kitni hai aur kab hai?', chunks, 5);
  assert.ok(wsResult.chunks.some((c) => c.sourceType === 'workshop'));

  // Resin care / cleaning question
  const careResult = retrieveRelevantChunks('how do I clean and maintain resin art?', chunks, 5);
  assert.ok(careResult.chunks.length > 0);
  const synth = synthesizeRagFallbackReply({
    query: 'how do I clean resin art?',
    retrieved: careResult.chunks,
    artworks: SEED_ARTWORKS,
    workshops: SEED_WORKSHOP_EVENTS,
    workshopConfig: SEED_WORKSHOP_CONFIG,
    settings: SEED_SITE_SETTINGS,
  });
  assert.ok(synth.reply.length > 40);

  // Greeting responds conversationally without dumping raw chunks
  const greet = synthesizeRagFallbackReply({
    query: 'hi kaise ho',
    retrieved: careResult.chunks,
    artworks: SEED_ARTWORKS,
    workshops: SEED_WORKSHOP_EVENTS,
    settings: SEED_SITE_SETTINGS,
  });
  assert.match(greet.reply, /Namaste/i);
  assert.equal(greet.matchedSlugs.length, 0);

  // COD / Payment policy question
  const cod = synthesizeRagFallbackReply({
    query: 'kya cash on delivery milega?',
    retrieved: careResult.chunks,
    artworks: SEED_ARTWORKS,
    workshops: SEED_WORKSHOP_EVENTS,
    settings: SEED_SITE_SETTINGS,
  });
  assert.match(cod.reply, /COD|Cash on Delivery/i);
});
