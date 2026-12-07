export const tutorialAssemblyPay=20_000;
export const tutorialSharePrice=150_000;
// The extra assembly above the share price also covers the order fee.
export const tutorialRequiredPay=(Math.floor(tutorialSharePrice/tutorialAssemblyPay)+1)*tutorialAssemblyPay;
