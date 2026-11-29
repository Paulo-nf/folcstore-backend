import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';
import { avaliacaoService } from './avaliacao.service';

const perfilPublico = { id: true, nome: true, regiaoProducao: true, biografia: true } as const;

async function comReputacao<T extends { id: string }>(artesaos: T[]) {
  const reputacao = await avaliacaoService.reputacao(artesaos.map(a => a.id));
  return artesaos.map(a => ({ ...a, notaMedia: reputacao.get(a.id)?.notaMedia ?? 0, totalAvaliacoes: reputacao.get(a.id)?.totalAvaliacoes ?? 0 }));
}

export const artesaoService = {
  async listar() {
    return comReputacao(await prisma.usuario.findMany({ where: { perfil: 'ARTESAO' }, select: perfilPublico, orderBy: { nome: 'asc' } }));
  },
  async buscar(id: string) {
    const artesao = await prisma.usuario.findFirst({ where: { id, perfil: 'ARTESAO' }, select: perfilPublico });
    if (!artesao) throw new AppError(404, 'Artesão não encontrado');
    return (await comReputacao([artesao]))[0];
  },
};
