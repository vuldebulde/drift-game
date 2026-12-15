// Spillets skærme (menu, garage, freestyle) som en lille tilstandsmaskine. Hver skærm bestemmer selv,
// hvad der er i scenen, og om input styrer bilen: handlers[name] = { enter(from), leave(to) }.

export function createScreens(handlers) {
  let current = null;

  return {
    get current() { return current; },

    /** Skifter skærm: den gamle forlades, før den nye vises. Samme skærm gør intet. */
    go(name) {
      if (!Object.hasOwn(handlers, name)) throw new Error(`Unknown screen: ${name}`);
      if (name === current) return;
      const old = current;
      if (old) handlers[old].leave?.(name);
      current = name;                // før enter: så kan enter selv gå videre (fx tilbage til menuen)
      handlers[name].enter?.(old);
    },
  };
}
