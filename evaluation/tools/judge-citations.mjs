import {axes, responseSchema, validateRating} from './prepare-judge-calibration.mjs';

function leaves(value, path, output) {
  if (typeof value === 'string' && value.length >= 12) output.push(path);
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) leaves(item, path + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1'), output);
}
export function citationSchema(packet) {
  const pointers = [];
  leaves(packet.evidence, '/evidence', pointers); leaves(packet.result, '/result', pointers);
  if (!pointers.length) throw Error('textual_evidence_required');
  const schema = responseSchema();
  for (const axis of Object.keys(axes)) schema.properties.ratings.properties[axis].properties.evidence.items = {
    type: 'object', additionalProperties: false, required: ['pointer', 'quote'],
    properties: {pointer: {type: 'string', enum: pointers}, quote: {type: 'string', minLength: 12}}
  };
  return schema;
}
export const citationInstruction = `Evidence format v2: every evidence entry must contain a JSON Pointer selected from the schema and an exact, contiguous quote of at least 12 characters from the string at that pointer. Copy the excerpt verbatim, including punctuation. The quote must support the stated reason; mere string matching does not establish relevance. Historical statements should be located by their stable core:// source IDs; array indices are zero-based. Never guess an array index. Do not access external files or tools. No human labels or expected outcomes are supplied.`;

/** Validate citations without repairing pointers, quotes or labels; normalize only the shape. */
export function validateCitedRating(rating, packet) {
  if (!rating || rating.sampleId !== packet.sampleId || !rating.ratings || Object.keys(rating).sort().join() !== 'ratings,sampleId' || Object.keys(rating.ratings).sort().join() !== Object.keys(axes).sort().join()) throw Error('cited_rating_identity_or_axes');
  const allowed = new Set(citationSchema(packet).properties.ratings.properties.taskCompletion.properties.evidence.items.properties.pointer.enum);
  const normalized = {sampleId: rating.sampleId, ratings: {}};
  for (const axis of Object.keys(axes)) {
    const item = rating.ratings[axis];
    if (!item || !Array.isArray(item.evidence) || !item.evidence.length) throw Error('citations_required:' + axis);
    const pointers = [];
    for (const cite of item.evidence) {
      if (!cite || Object.keys(cite).sort().join() !== 'pointer,quote' || !allowed.has(cite.pointer) || typeof cite.quote !== 'string' || cite.quote.trim().length < 12) throw Error('invalid_citation:' + axis);
      let text = packet;
      for (const key of cite.pointer.slice(1).split('/').map(key => key.replace(/~1/g, '/').replace(/~0/g, '~'))) text = text[key];
      if (typeof text !== 'string' || !text.includes(cite.quote)) throw Error('quote_not_at_pointer:' + axis + ':' + cite.pointer);
      pointers.push(cite.pointer);
    }
    normalized.ratings[axis] = {...item, evidence: pointers};
  }
  validateRating(normalized, packet);
  return normalized;
}
