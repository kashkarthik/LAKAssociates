// Shared shape for useActionState-backed forms: the initial state and every
// return path must resolve to this exact type, or TypeScript infers a
// narrower type from whichever branch it sees and the two stop matching.
export type ActionState = { error: string | null };
