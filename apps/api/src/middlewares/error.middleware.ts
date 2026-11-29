import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error';

function validationMessage(issue: ZodError['issues'][number]): string {
  switch (issue.code) {
    case 'invalid_type':
      return 'O tipo de dado indicado não é válido.';
    case 'too_small':
      return 'O valor está abaixo do mínimo permitido.';
    case 'too_big':
      return 'O valor excede o máximo permitido.';
    case 'invalid_format':
      return 'O formato indicado não é válido.';
    case 'invalid_value':
      return 'O valor seleccionado não é válido.';
    case 'unrecognized_keys':
      return 'Existem campos não reconhecidos.';
    case 'not_multiple_of':
      return 'O valor não respeita o incremento permitido.';
    case 'custom':
      return /^Invalid input/i.test(issue.message) ? 'Os dados indicados não são válidos.' : issue.message;
    default:
      return /^Invalid input/i.test(issue.message) ? 'Os dados indicados não são válidos.' : issue.message;
  }
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: 'Dados de entrada inválidos.',
      details: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: validationMessage(issue),
      })),
    });
  }

  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    return res.status(400).json({ error: 'JSON de entrada inválido.' });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error('Erro interno não tratado:', error);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
};
