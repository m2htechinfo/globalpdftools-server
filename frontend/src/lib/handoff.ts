/** In-memory hand-off of files dropped on the homepage to the chosen tool (never persisted). */
let pending: File[] = [];
export const setHandoff = (f: File[]) => { pending = f; };
export const takeHandoff = () => { const f = pending; pending = []; return f; };
