import { RequestError } from '../data/api.ts';

export function ErrorNotice({ error }: { readonly error: unknown }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  const hint = error instanceof RequestError ? error.hint : undefined;
  return (
    <div className="notice notice--error" role="alert">
      <strong>{message}</strong>
      {hint && <p>{hint}</p>}
    </div>
  );
}
