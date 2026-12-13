export const PASSWORD_MIN_LENGTH = 10;

const LETTER_REGEX = /[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]/;
const NUMBER_REGEX = /\d/;
const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?~`€·¿¡]/;

export type PasswordCheck = {
  length: boolean;
  letter: boolean;
  number: boolean;
  symbol: boolean;
};

export function checkPassword(value: string): PasswordCheck {
  return {
    length: value.length >= PASSWORD_MIN_LENGTH,
    letter: LETTER_REGEX.test(value),
    number: NUMBER_REGEX.test(value),
    symbol: SYMBOL_REGEX.test(value),
  };
}

export function isPasswordStrong(value: string): boolean {
  const c = checkPassword(value);
  return c.length && c.letter && c.number && c.symbol;
}
