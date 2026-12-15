// En tur i Freestyle: pengene og pointene går fra gemningen ind i scoreren, når kørslen starter, og
// tilbage (med en combo i gang banket), når man forlader banen. Ren logik uden three.js.
//
// Kun en tur, der faktisk startede, skrives tilbage: Freestyle kan blive afvist, før scoreren har fået
// pengene (fx hvis den valgte bil er solgt imens), og så ville scorerens $0 ellers overskrive gemningen.

export function createDriveSession(save, scorer) {
  let open = false;
  return {
    begin() {
      scorer.state.money = save.money;
      scorer.state.totalPoints = save.totalPoints;
      open = true;
    },
    /** → true, hvis gemningen er ændret (og skal skrives). */
    end() {
      if (!open) return false;
      open = false;
      scorer.bankNow();
      save.money = scorer.state.money;
      save.totalPoints = scorer.state.totalPoints;
      return true;
    },
  };
}
