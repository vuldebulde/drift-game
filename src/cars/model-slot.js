// Pladsen til den viste bilmodel: kun den nyeste indlæsning kommer frem, og en model, der ikke længere
// vises, frigives. Erstatter tælleren, main.js havde til Car detail, og bruges også, når man klikker sig
// gennem garagen, mens biler hentes.

/**
 * load(key, onProgress) → Promise<model>; dispose(model) frigiver en model (og tager den ud af scenen).
 * show(key) → Promise<model | null>: null betyder, at et nyere valg overtog.
 */
export function createModelSlot({ load, dispose }) {
  let current = null;              // { key, model }
  let request = 0;
  let loading = null;              // { key, request, promise }: den nyeste hentning, mens den kører

  return {
    get current() { return current; },
    /** Nøglen på den nyeste hentning, mens den kører; null, når intet hentes, eller et nyere valg overtog. */
    get pending() { return loading?.request === request ? loading.key : null; },

    show(key, onProgress) {
      // Samme bil, som allerede hentes (et klik på feltet og så Drive): del hentningen.
      if (loading?.key === key && loading.request === request) return loading.promise;
      const mine = ++request;
      if (current?.key === key) return Promise.resolve(current.model);   // allerede vist: en ventende hentning droppes
      const promise = load(key, onProgress).then(model => {
        if (mine !== request) { dispose(model); return null; }
        const old = current;
        current = { key, model };
        if (old) dispose(old.model);   // først nu: den gamle står der, indtil den nye er klar
        return model;
      }, err => {
        if (mine !== request) return null;   // et nyere valg overtog: fejlen betyder intet
        throw err;
      }).finally(() => {
        if (loading?.request === mine) loading = null;
      });
      loading = { key, request: mine, promise };
      return promise;
    },

    /** Dropper en hentning i gang (den hentede model frigives, når den kommer). */
    cancel() { request++; },

    /** Ingen bil: den viste frigives straks, og en hentning i gang droppes (en bil uden model). */
    clear() {
      request++;
      if (current) dispose(current.model);
      current = null;
    },
  };
}
