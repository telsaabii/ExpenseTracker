'use client';
import { useActionState } from 'react';
import { addWishAction, type WishFormState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';

export function WishForm() {
  const [state, action, pending] = useActionState<WishFormState, FormData>(addWishAction, { errors: {} });
  const e = state.errors;
  const onSubmit = useSubmit(action);
  return (
    <form key={state.savedAt ?? 0} onSubmit={onSubmit} className="space-y-3">
      <div>
        <label className="label" htmlFor="name">What do you want?</label>
        <input id="name" name="name" className="input" placeholder="New laptop" />
        <FieldError msg={e.name} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="price">Price</label>
          <input id="price" name="price" className="input" inputMode="decimal" placeholder="0.00" />
          <FieldError msg={e.price} />
        </div>
        <div>
          <label className="label" htmlFor="priceMax">Up to (optional)</label>
          <input id="priceMax" name="priceMax" className="input" inputMode="decimal" placeholder="0.00" />
          <FieldError msg={e.priceMax} />
        </div>
      </div>
      <p className="-mt-1 text-xs text-stone-500">Not sure of the price? Fill in both for a range.</p>
      <div>
        <label className="label" htmlFor="priority">Priority</label>
        <select id="priority" name="priority" className="input" defaultValue="2">
          <option value="1">High</option><option value="2">Medium</option><option value="3">Low</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="targetDate">Want it by (optional)</label>
        <input id="targetDate" name="targetDate" type="date" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="url">Link (optional)</label>
        <input id="url" name="url" className="input" placeholder="https://…" />
      </div>
      <button className="btn" disabled={pending}>{pending ? 'Adding…' : 'Add to wishlist'}</button>
      {state.savedAt && <span className="ml-3 text-sm text-emerald-700">Added ✓</span>}
    </form>
  );
}
