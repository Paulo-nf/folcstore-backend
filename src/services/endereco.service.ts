import { z } from 'zod';
import { AppError } from '../errors/AppError';
import { enderecoRepository } from '../repositories/endereco.repository';
import { enderecoSchema } from '../validators/compra.schema';

const LIMITE_ENDERECOS = 20;

export const enderecoService = {
  listar: (usuarioId: string) => enderecoRepository.listar(usuarioId),
  async adicionar(usuarioId: string, endereco: z.infer<typeof enderecoSchema>) {
    if (await enderecoRepository.contar(usuarioId) >= LIMITE_ENDERECOS) throw new AppError(422, `Limite de ${LIMITE_ENDERECOS} endereços`);
    return enderecoRepository.criar({ ...endereco, usuarioId });
  },
  async remover(usuarioId: string, id: string) {
    if (!(await enderecoRepository.remover(id, usuarioId))) throw new AppError(404, 'Endereço não encontrado');
  },
};
