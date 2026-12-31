// Short sums of what was sent online, to see whether anything changed since.
/** The clock of a long journey moves without anybody playing, so it does not count. */
const still = (key, value) => key === 'seen' ? undefined : value;
/** The same whatever order the parts were written in: a save that was opened again lists some of them differently. */
const sorted = (key, value) => value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : 1)) : value;
async function sumOf(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
}
/** The sum to keep, and is(other): whether that one was made of the same. At first the order counted; those sums are still kept in browsers and hold as long as nothing changes. */
export async function sumsOf(body) {
  const plain = JSON.stringify(body, still), sum = await sumOf(JSON.stringify(JSON.parse(plain), sorted)), old = await sumOf(plain);
  return { sum, is: other => other === sum || other === old };
}
