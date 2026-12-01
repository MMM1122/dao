/** References. Only real, verifiable works are listed. */
export interface Ref {
  id: string;
  cite: string;
  url?: string;
  topic: "tradition" | "library" | "math" | "cognition" | "philosophy" | "ai" | "society";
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
  { id: "turchin-2003", topic: "society", cite: "Turchin, P. (2003). Historical Dynamics: Why States Rise and Fall. Princeton University Press." },
  { id: "turchin-seshat", topic: "society", cite: "Turchin, P., et al. (2015). Seshat: The Global History Databank. Cliodynamics, 6(1), 77–107.", url: "https://doi.org/10.21237/C7clio6127917" },
  { id: "dahl-1957", topic: "society", cite: "Dahl, R. A. (1957). The concept of power. Behavioral Science, 2(3), 201–215." },
  { id: "bachrach-1962", topic: "society", cite: "Bachrach, P., & Baratz, M. S. (1962). Two faces of power. American Political Science Review, 56(4), 947–952." },
  { id: "lukes", topic: "society", cite: "Lukes, S. (2005). Power: A Radical View (2nd ed.; 1st ed. 1974). Palgrave Macmillan." },
  { id: "foucault-pk", topic: "society", cite: "Foucault, M. (1980). Power/Knowledge: Selected Interviews and Other Writings, 1972–1977 (C. Gordon, Ed.). Pantheon." },
  { id: "arrow-1951", topic: "society", cite: "Arrow, K. J. (1951). Social Choice and Individual Values. Wiley." },
  { id: "ostrom-1990", topic: "society", cite: "Ostrom, E. (1990). Governing the Commons: The Evolution of Institutions for Collective Action. Cambridge University Press." },
  { id: "schelling-1978", topic: "society", cite: "Schelling, T. C. (1978). Micromotives and Macrobehavior. W. W. Norton." },
  { id: "north-1990", topic: "society", cite: "North, D. C. (1990). Institutions, Institutional Change and Economic Performance. Cambridge University Press." },
  { id: "acemoglu-johnson-2023", topic: "society", cite: "Acemoglu, D., & Johnson, S. (2023). Power and Progress: Our Thousand-Year Struggle Over Technology and Prosperity. PublicAffairs." },
  { id: "acemoglu-restrepo-2019", topic: "society", cite: "Acemoglu, D., & Restrepo, P. (2019). Automation and new tasks: How technology displaces and reinstates labor. Journal of Economic Perspectives, 33(2), 3–30.", url: "https://doi.org/10.1257/jep.33.2.3" },
  { id: "marwan-2007", topic: "math", cite: "Marwan, N., Romano, M. C., Thiel, M., & Kurths, J. (2007). Recurrence plots for the analysis of complex systems. Physics Reports, 438(5–6), 237–329.", url: "https://doi.org/10.1016/j.physrep.2006.11.001" },
  { id: "torrence-1998", topic: "math", cite: "Torrence, C., & Compo, G. P. (1998). A practical guide to wavelet analysis. Bulletin of the American Meteorological Society, 79(1), 61–78." },
  { id: "eckmann-1987", topic: "math", cite: "Eckmann, J.-P., Kamphorst, S. O., & Ruelle, D. (1987). Recurrence plots of dynamical systems. Europhysics Letters, 4(9), 973–977." },
  { id: "bolt-2024", topic: "society", cite: "Bolt, J., & van Zanden, J. L. (2025). Maddison-style estimates of the evolution of the world economy: A new 2023 update. Journal of Economic Surveys, 39(2), 631–671.", url: "https://doi.org/10.1111/joes.12618" },
];
