import { useCallback, useRef } from 'react';

/**
 * Remembers each form field's input by name, so that after a failed
 * validation the submit handler can move focus to the first field in error.
 *
 *   const { register, focus } = useFieldFocus<'email' | 'password'>();
 *   <TextField inputRef={register('email')} … />
 *   if (firstInvalid) focus(firstInvalid);
 */
export function useFieldFocus<Field extends string>() {
  const inputs = useRef(new Map<Field, HTMLInputElement>());

  /** Ref callback for the field's input. */
  const register = useCallback(
    (field: Field) => (input: HTMLInputElement | null) => {
      if (input) inputs.current.set(field, input);
      else inputs.current.delete(field);
    },
    [],
  );

  const focus = useCallback((field: Field) => inputs.current.get(field)?.focus(), []);

  return { register, focus };
}
