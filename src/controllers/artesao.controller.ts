import { RequestHandler } from 'express';
import { artesaoService } from '../services/artesao.service';
import { idSchema } from '../validators/comum.schema';

export const listar: RequestHandler = async (_req, res) => {
  res.json(await artesaoService.listar());
};
export const buscar: RequestHandler = async (req, res) => {
  res.json(await artesaoService.buscar(idSchema.parse(req.params.id)));
};
