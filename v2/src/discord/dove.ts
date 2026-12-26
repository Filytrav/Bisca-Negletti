/** Discord apre il gioco con ?frame_id=… nell'indirizzo. Sta da solo: lo chiedono anche i file che devono restare leggeri. */
export const inDiscord = typeof location !== 'undefined' && new URLSearchParams(location.search).has('frame_id')
