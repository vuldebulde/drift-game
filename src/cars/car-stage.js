// Bilen på udstillingsgulvet (menuen, garagen) og den, der køres: hvilken bil og hvilken udgave (High/Light),
// der hentes, når man klikker, går videre eller skifter Car detail. Modellen selv ligger i model-pladsen.

/**
 * slot: createModelSlot; carById(id) → def | null; detailFor() → 'high' | 'light' (Car detail og Auto);
 * track(label) → { progress(loaded, total), done() } (indlæsningsbjælken); place(model, def) sætter bilen i scenen.
 */
export function createCarStage({ slot, carById, detailFor, track, place }) {
  let wanted = null;                     // id på den bil, der sidst blev bedt om
  const split = key => {
    const [id, detail] = key.split('|');
    return { id, detail };
  };

  /** Den viste bil: { id, detail, model } eller null. */
  function shown() {
    const c = slot.current;
    return c ? { ...split(c.key), model: c.model } : null;
  }

  /**
   * Henter bilen `id` og viser den. Uden `detail`: hentes bilen allerede i en udgave (fx efter et Car
   * detail-skift), ventes der på den; er den vist, beholdes udgaven (Auto, der har skruet ned, skifter ikke
   * bilen); ellers vælger Car detail udgaven. Biler uden model giver et tomt gulv.
   * → model, eller null hvis et nyere valg overtog.
   */
  function show(id, { detail } = {}) {
    const def = carById(id);
    wanted = id;
    if (!def) {
      slot.clear();
      return Promise.resolve(null);
    }
    const pending = slot.pending ? split(slot.pending) : null;
    const cur = shown();
    const want = detail
      ?? (pending?.id === id ? pending.detail
        : cur?.id === id ? cur.detail
          : detailFor());
    const job = track(`Loading ${def.name}`);
    return slot.show(`${id}|${want}`, (l, t) => job.progress(l, t))
      .finally(() => job.done())
      .then(model => {
        if (model) place(model, def);
        return model;
      });
  }

  return {
    get wanted() { return wanted; },
    shown,
    show,
    /**
     * Car detail er skiftet: den bil, der sidst blev bedt om, hentes i udgaven `detail` – også når den
     * stadig hentes, og en anden bil står på gulvet imens (ellers kom den forkerte bil frem).
     */
    reload(detail) {
      return wanted ? show(wanted, { detail }) : Promise.resolve(null);
    },
  };
}
