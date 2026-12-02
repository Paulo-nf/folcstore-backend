import { RequestHandler } from 'express';
import { saudeService } from '../services/saude.service';

export const verificar: RequestHandler = async (_req, res) => {
  res.json(await saudeService.verificar());
};
