/**
 * Names for the ids on splits and repayments. Only people still on the trip have a name; others are
 * "Someone who left" (numbered if there are several, so they can be told apart).
 */
export type Person = { id: string; name: string };

export function namePeople(
  ids: Iterable<string>,
  members: readonly { user_id: string; display_name: string }[],
  userId: string,
): Person[] {
  const known = new Set(members.map((m) => m.user_id));
  const people: Person[] = members.map((m) => ({ id: m.user_id, name: m.user_id === userId ? `${m.display_name} (you)` : m.display_name }));
  const gone = [...new Set(ids)].filter((id) => !known.has(id)).sort();
  gone.forEach((id, i) => people.push({ id, name: gone.length > 1 ? `Someone who left ${i + 1}` : 'Someone who left' }));
  return people;
}
