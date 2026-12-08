export function mapApiFieldErrors(
  fieldErrors: Record<string, string>,
  controlIds: Record<string, string>,
): { errors: Record<string, string>; hasUnmappedErrors: boolean } {
  const errors: Record<string, string> = {};
  let hasUnmappedErrors = false;

  for (const [field, message] of Object.entries(fieldErrors)) {
    const controlId = controlIds[field];
    if (controlId) errors[controlId] = message;
    else hasUnmappedErrors = true;
  }

  return { errors, hasUnmappedErrors };
}
