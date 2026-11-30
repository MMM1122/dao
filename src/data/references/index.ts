/** References. Only real, verifiable works are listed. */
export interface Ref {
  id: string;
  cite: string;
  url?: string;
  topic: "tradition" | "library" | "math" | "cognition" | "philosophy" | "ai";
}

export const REFERENCES: Ref[] = [
  { id: "legge", topic: "tradition", cite: "Legge, J. (Trans.) (1882). The Yî King. Sacred Books of the East, Vol. 16. Oxford: Clarendon Press. (Public domain.)" },
  { id: "wilhelm", topic: "tradition", cite: "Wilhelm, R. (Trans.), & Baynes, C. F. (Eng. Trans.) (1967). The I Ching or Book of Changes (3rd ed.). Princeton University Press." },
  { id: "iztro", topic: "library", cite: "SylarLong. iztro — a lightweight JavaScript library for Zi Wei Dou Shu astrolabes (MIT License).", url: "https://github.com/SylarLong/iztro" },
  { id: "iztro-docs", topic: "library", cite: "iztro documentation.", url: "https://docs.iztro.com/" },
  { id: "harary", topic: "math", cite: "Harary, F., Hayes, J. P., & Wu, H.-J. (1988). A survey of the theory of hypercube graphs. Computers & Mathematics with Applications, 15(4), 277–289." },
  { id: "strogatz", topic: "math", cite: "Strogatz, S. H. (2015). Nonlinear Dynamics and Chaos (2nd ed.). Westview Press." },
  { id: "butcher", topic: "math", cite: "Butcher, J. C. (2016). Numerical Methods for Ordinary Differential Equations (3rd ed.). Wiley." },
  { id: "metropolis", topic: "math", cite: "Metropolis, N., & Ulam, S. (1949). The Monte Carlo method. Journal of the American Statistical Association, 44(247), 335–341." },
  { id: "hyndman", topic: "math", cite: "Hyndman, R. J., & Fan, Y. (1996). Sample quantiles in statistical packages. The American Statistician, 50(4), 361–365." },
  { id: "sutton", topic: "ai", cite: "Sutton, R. S., & Barto, A. G. (2018). Reinforcement Learning: An Introduction (2nd ed.). MIT Press." },
  { id: "newell", topic: "ai", cite: "Newell, A., & Simon, H. A. (1976). Computer science as empirical inquiry: Symbols and search. Communications of the ACM, 19(3), 113–126." },
  { id: "pearl", topic: "ai", cite: "Pearl, J. (2009). Causality: Models, Reasoning, and Inference (2nd ed.). Cambridge University Press." },
  { id: "perdomo", topic: "ai", cite: "Perdomo, J., Zrnic, T., Mendler-Dünner, C., & Hardt, M. (2020). Performative prediction. Proceedings of the 37th International Conference on Machine Learning (ICML), PMLR 119." },
  { id: "forer", topic: "cognition", cite: "Forer, B. R. (1949). The fallacy of personal validation: A classroom demonstration of gullibility. Journal of Abnormal and Social Psychology, 44(1), 118–123." },
  { id: "nickerson", topic: "cognition", cite: "Nickerson, R. S. (1998). Confirmation bias: A ubiquitous phenomenon in many guises. Review of General Psychology, 2(2), 175–220." },
  { id: "tversky", topic: "cognition", cite: "Tversky, A., & Kahneman, D. (1981). The framing of decisions and the psychology of choice. Science, 211(4481), 453–458." },
  { id: "merton", topic: "cognition", cite: "Merton, R. K. (1948). The self-fulfilling prophecy. The Antioch Review, 8(2), 193–210." },
  { id: "vohs", topic: "cognition", cite: "Vohs, K. D., & Schooler, J. W. (2008). The value of believing in free will: Encouraging a belief in determinism increases cheating. Psychological Science, 19(1), 49–54. (Replication results for this effect have been mixed.)" },
  { id: "carlson", topic: "cognition", cite: "Carlson, S. (1985). A double-blind test of astrology. Nature, 318, 419–425." },
  { id: "sep-compat", topic: "philosophy", cite: "McKenna, M., & Coates, D. J. Compatibilism. In The Stanford Encyclopedia of Philosophy.", url: "https://plato.stanford.edu/entries/compatibilism/" },
  { id: "sep-det", topic: "philosophy", cite: "Hoefer, C. Causal Determinism. In The Stanford Encyclopedia of Philosophy.", url: "https://plato.stanford.edu/entries/determinism-causal/" },
];
