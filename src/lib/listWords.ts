/** "Furina", "Furina and Kazuha", "Furina, Kazuha and Xianyun" */
export const listWords = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
