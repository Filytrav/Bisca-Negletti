/**
 * Chi sta dietro al bancone (screens/Bancone.tsx): l'account di Filippo. Lo stesso uid finisce nelle regole di Firebase,
 * che sono quelle che contano davvero: qui serve solo a mostrare la pagina. Se cambia: node firebase/genera.mjs e regole da incollare.
 */
export const CAPO: string = 'vb0dCRYZJ1cAq7szvQ58GbXaAEB3'

/** Account veri della crew: dal bancone non si cancellano, così non spariscono per sbaglio insieme ai profili di prova con lo stesso nick. */
export const PROTETTI: readonly string[] = [CAPO, 'u9g3zv6BW3aH8FtCPsv53xchBem2', '4uiXhJtJMOedLEf4u176Y2gUjTE2']
