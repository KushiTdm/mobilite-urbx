import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Close } from './Icons';
import { getProduct } from '../data';
import { clearCart, openCart, priceOf, refreshStock, setQty, shop, stockOf, useShop } from '../shop';

const LIME = '#c5f50a';
const field = 'w-full min-h-[46px] border border-gray-300 px-3 text-base sm:text-sm text-dark focus:outline-none focus:border-dark';
const euro = (n: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

export default function CartDrawer() {
  const { lines, open } = useShop();
  const [step, setStep] = useState<'cart' | 'pay' | 'done'>('cart');
  const [f, setF] = useState({ name: '', email: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ reference: string; total: number } | null>(null);
  const ids = Object.keys(lines).filter(getProduct);
  const total = ids.reduce((s, id) => s + priceOf(id) * lines[id], 0);

  useEffect(() => {
    if (open) { refreshStock(); setError(''); if (step === 'done') setStep('cart'); }
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const pay = async (outcome: 'ok' | 'refused') => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await shop.order({ ...f, lines: ids.map((item) => ({ item, qty: lines[item] })), payment: outcome, locale: 'fr' });
      setDone(r); setStep('done'); clearCart();
    } catch (ex) {
      const code = (ex as { code?: string }).code;
      setError(code === 'payment_refused' ? 'Paiement refusé (simulation). Votre panier est conservé, vous pouvez réessayer.'
        : code === 'order_stock' ? 'Le stock a changé : un article n’est plus disponible en quantité suffisante.'
        : code === 'rate_limited' ? 'Trop de commandes. Réessayez plus tard.' : 'Commande impossible. Réessayez.');
      if (code === 'order_stock') { await refreshStock(); setStep('cart'); }
    } finally { setBusy(false); }
  };
  const toPay = (e: FormEvent) => { e.preventDefault(); void pay('ok'); };

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 flex justify-end" onClick={() => openCart(false)}>
      <div role="dialog" aria-modal="true" aria-label="Panier" className="w-full max-w-md h-[100dvh] bg-white flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h2 className="font-condensed font-900 uppercase text-2xl text-dark">{step === 'cart' ? 'Panier' : step === 'pay' ? 'Paiement' : 'Merci !'}</h2>
          <button aria-label="Fermer" className="w-11 h-11 flex items-center justify-center" onClick={() => openCart(false)}><Close size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === 'cart' && (!ids.length ? <p className="text-gray-500 py-10 text-center">Votre panier est vide.</p> : ids.map((id) => {
            const p = getProduct(id)!; const stock = stockOf(id);
            return (
              <div key={id} className="flex gap-3 py-3 border-b border-gray-100">
                <img src={p.image} alt="" className="w-20 h-20 object-cover bg-[#f0f0ea]" />
                <div className="flex-1 min-w-0">
                  <p className="font-condensed font-700 text-dark leading-tight">{p.name}</p>
                  <p className="text-sm text-gray-500">{euro(priceOf(id))}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <button aria-label="Moins" className="w-9 h-9 border border-gray-300" onClick={() => setQty(id, lines[id] - 1)}>−</button>
                    <span className="tabular-nums">{lines[id]}</span>
                    <button aria-label="Plus" className="w-9 h-9 border border-gray-300 disabled:opacity-40" disabled={stock !== null && lines[id] >= stock} onClick={() => setQty(id, lines[id] + 1)}>+</button>
                    {stock !== null && lines[id] > stock && <span className="text-xs text-red-700">{stock ? `Plus que ${stock}` : 'Rupture'}</span>}
                  </div>
                </div>
              </div>
            );
          }))}

          {step === 'pay' && (
            <form id="pay" onSubmit={toPay} className="space-y-3">
              <label className="block text-xs uppercase tracking-widest text-gray-500">Nom complet<input required className={field} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <label className="block text-xs uppercase tracking-widest text-gray-500">E-mail<input required type="email" className={field} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="block text-xs uppercase tracking-widest text-gray-500">Adresse de livraison<input required className={field} autoComplete="street-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
              <div className="border border-dashed border-gray-300 p-4 text-sm text-gray-600">
                <strong className="text-dark">Paiement simulé.</strong> Aucune carte n’est demandée et rien n’est débité. Démonstration NeuraWeb : n’entrez pas de données réelles, tout est effacé sous 1 h.
              </div>
            </form>
          )}

          {step === 'done' && done && (
            <div className="text-center py-10" role="status">
              <p className="font-condensed font-900 uppercase text-3xl text-dark mb-2">Commande confirmée</p>
              <p className="text-gray-600">Paiement simulé de {euro(done.total)}.<br />Référence <strong>{done.reference}</strong></p>
            </div>
          )}
          {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        </div>

        <div className="border-t border-gray-200 px-5 py-4 space-y-2">
          {step !== 'done' && <div className="flex justify-between font-condensed font-800 text-xl text-dark"><span>Total</span><span>{euro(total)}</span></div>}
          {step === 'cart' && <button disabled={!ids.length} onClick={() => { setStep('pay'); setError(''); }} className="w-full py-4 font-condensed font-700 tracking-widest uppercase text-sm text-dark disabled:opacity-40" style={{ backgroundColor: LIME }}>Commander</button>}
          {step === 'pay' && (
            <>
              <button type="submit" form="pay" disabled={busy || !ids.length} className="w-full py-4 font-condensed font-700 tracking-widest uppercase text-sm text-dark disabled:opacity-50" style={{ backgroundColor: LIME }}>{busy ? 'Paiement…' : `Payer ${euro(total)} (simulation)`}</button>
              <div className="flex justify-between text-xs">
                <button className="underline py-2" onClick={() => setStep('cart')}>Retour au panier</button>
                <button className="underline py-2 text-gray-500" disabled={busy} onClick={() => { const form = document.getElementById('pay') as HTMLFormElement; if (form.reportValidity()) void pay('refused'); }}>Simuler un paiement refusé</button>
              </div>
            </>
          )}
          {step === 'done' && <button onClick={() => { setStep('cart'); openCart(false); }} className="w-full py-4 font-condensed font-700 tracking-widest uppercase text-sm bg-dark text-white">Continuer mes achats</button>}
        </div>
      </div>
    </div>
  );
}
