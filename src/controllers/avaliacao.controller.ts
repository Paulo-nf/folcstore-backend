import { RequestHandler } from 'express';
import { avaliacaoService } from '../services/avaliacao.service';
import { avaliacaoSchema, filtroAvaliacoesSchema } from '../validators/avaliacao.schema';

export const listar: RequestHandler = async (req, res) => {
  res.json(await avaliacaoService.listar(filtroAvaliacoesSchema.parse(req.query)));
};
export const criar: RequestHandler = async (req, res) => {
  res.status(201).json(await avaliacaoService.criar(req.usuario!.id, avaliacaoSchema.parse(req.body)));
};
