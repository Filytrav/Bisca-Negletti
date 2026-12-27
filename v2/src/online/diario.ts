import { deleteField, doc, runTransaction } from 'firebase/firestore'
import { ensureUser, getFs } from './firebase'

/**
 * Errori e segnalazioni stanno in users/<uid>/privato/diario: li legge solo chi li ha scritti, e Filippo da dietro al bancone (screens/Bancone.tsx).
 * Nella 1 erano nel profilo, che leggono tutti per le classifiche: alla prima scrittura quelli vecchi si spostano qui.
 */
export async function scriviDiario<T>(campo: 'errors' | 'reports', aggiungi: (cur: T[]) => T[]) {
  const u = await ensureUser()
  const profilo = doc(getFs(), 'users', u.uid)
  const diario = doc(profilo, 'privato', 'diario')
  await runTransaction(getFs(), async (tx) => {
    const [d, p] = [(await tx.get(diario)).data(), (await tx.get(profilo)).data()]
    tx.set(diario, { [campo]: aggiungi((d?.[campo] ?? p?.[campo] ?? []) as T[]) }, { merge: true })
    if (p?.[campo]) tx.update(profilo, { [campo]: deleteField() })
  })
}
