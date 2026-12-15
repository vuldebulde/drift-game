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

  return {
    get current() { return current; },

    show(key, onProgress) {
      const mine = ++request;
      if (current?.key === key) return Promise.resolve(current.model);   // allerede vist: en ventende hentning droppes
      return load(key, onProgress).then(model => {
        if (mine !== request) { dispose(model); return null; }
        const old = current;
        current = { key, model };
        if (old) dispose(old.model);   // først nu: den gamle står der, indtil den nye er klar
        return model;
      }, err => {
        if (mine !== request) return null;   // et nyere valg overtog: fejlen betyder intet
        throw err;
      });
    },

    /** Dropper en hentning i gang (den hentede model frigives, når den kommer). */
    cancel() { request++; },
  };
}
