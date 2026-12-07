import { ValidationOptions } from 'class-validator';

/** Mensaje para los datos que la Matriz PLD necesita para evaluar al acreditado. */
export const OBLIGATORIO: ValidationOptions = {
  message: '$property es obligatorio para la evaluación PLD',
};
