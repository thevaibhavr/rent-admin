import type { FieldError } from '@/app/api/categories/validation';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function validateText(
  body: Record<string, unknown>,
  field: string,
  label: string,
  min: number,
  max: number,
  partial: boolean,
  errors: FieldError[],
) {
  if (partial && body[field] === undefined) return;
  const value = typeof body[field] === 'string' ? body[field].trim() : body[field];
  if (typeof value === 'string') body[field] = value;
  if (value === undefined || value === '') return;
  if (typeof value !== 'string' || value.length < min || value.length > max) {
    errors.push({
      type: 'field',
      value,
      msg: `${label} must be between ${min} and ${max} characters`,
      path: field,
      location: 'body',
    });
  }
}

export function validateBusTimingBody(
  body: Record<string, unknown>,
  partial: boolean,
): FieldError[] {
  const errors: FieldError[] = [];
  const push = (value: unknown, msg: string, path: string) =>
    errors.push({ type: 'field', value, msg, path, location: 'body' });

  validateText(body, 'busName', 'Bus name', 2, 100, partial, errors);
  validateText(body, 'fromLocation', 'Starting location', 2, 100, partial, errors);
  validateText(body, 'toLocation', 'Destination location', 2, 100, partial, errors);
  validateText(body, 'route', 'Route', 2, 300, partial, errors);

  for (const field of ['dalodaTime', 'destinationTime'] as const) {
    if (partial && body[field] === undefined) continue;
    const value = typeof body[field] === 'string' ? body[field].trim() : body[field];
    if (typeof value === 'string') body[field] = value;
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string' || !TIME_REGEX.test(value)) {
      push(value, 'Time must use HH:mm format', field);
    }
  }

  if (!partial || body.contactNumber !== undefined) {
    const value =
      typeof body.contactNumber === 'string'
        ? body.contactNumber.trim()
        : body.contactNumber;
    if (typeof value === 'string') body.contactNumber = value;
    if (value !== undefined && value !== '') {
      const digits = typeof value === 'string' ? value.replace(/\D/g, '') : '';
      if (
        typeof value !== 'string' ||
        digits.length < 10 ||
        digits.length > 15 ||
        !/^[+\d][\d\s-]*$/.test(value)
      ) {
        push(value, 'Contact number must contain 10 to 15 digits', 'contactNumber');
      }
    }
  }

  if (body.image !== undefined) {
    if (typeof body.image !== 'string' || body.image.length > 1000) {
      push(body.image, 'Image URL cannot be more than 1000 characters', 'image');
    } else {
      body.image = body.image.trim();
    }
  }

  if (body.note !== undefined) {
    if (typeof body.note !== 'string' || body.note.length > 1000) {
      push(body.note, 'Note cannot be more than 1000 characters', 'note');
    } else {
      body.note = body.note.trim();
    }
  }

  return errors;
}
