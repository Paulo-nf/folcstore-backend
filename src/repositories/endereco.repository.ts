import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export const enderecoRepository = {
  listar: (usuarioId: string) => prisma.endereco.findMany({ where: { usuarioId }, orderBy: { id: 'asc' } }),
  contar: (usuarioId: string) => prisma.endereco.count({ where: { usuarioId } }),
  criar: (data: Prisma.EnderecoUncheckedCreateInput) => prisma.endereco.create({ data }),
  /** Só remove endereço do próprio usuário; devolve false se não havia. */
  async remover(id: string, usuarioId: string) {
    const { count } = await prisma.endereco.deleteMany({ where: { id, usuarioId } });
    return count > 0;
  },
};
