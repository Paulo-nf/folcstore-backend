import { RequestHandler } from 'express';
import { gerarRecomendacoes } from '../services/recomendacao.service';
import { recomendacaoLoteSchema, recomendacaoSchema } from '../validators/recomendacao.schema';

export const recomendar: RequestHandler = async (req, res) => {
  const { produtoId, modo, limite } = recomendacaoSchema.parse(req.query);
  res.json(await gerarRecomendacoes(modo, limite, { produtoId }));
};

export const recomendarLote: RequestHandler = async (req, res) => {
  const { modo, limite } = recomendacaoLoteSchema.parse(req.body);
  res.json(await gerarRecomendacoes(modo, limite, { idArtesao: req.usuario!.id }));
};
