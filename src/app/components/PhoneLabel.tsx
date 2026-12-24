import { pageLanguage } from '../text/text.mjs';

/**
 * A label with a shorter form for phones. Spanish labels that wrap onto three or four lines in a phone's narrow
 * columns have a short form in the wording files; from the "sm" width (640 px) up the full label is shown, as before.
 * English labels are left as they are.
 */
export function PhoneLabel({ full, short }: { full: string; short?: string | null }) {
  if (pageLanguage() !== 'es' || !short || short === full) return <>{full}</>;
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{full}</span>
    </>
  );
}
