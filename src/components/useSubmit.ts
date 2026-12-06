'use client';
import { startTransition, type FormEvent } from 'react';

/**
 * onSubmit handler for useActionState forms that does NOT trigger React's automatic form reset.
 * (Passing a function to <form action> resets uncontrolled fields after every submit, even when
 * the action returns validation errors, which silently reverts what the user typed.)
 * Successful saves still reset by remounting the form via `key`.
 */
export function useSubmit(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
}
