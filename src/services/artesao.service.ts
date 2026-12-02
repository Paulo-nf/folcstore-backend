import { AppError } from '../errors/AppError';
import { usuarioRepository } from '../repositories/usuario.repository';
import { avaliacaoService } from './avaliacao.service';

async function comReputacao<T extends { id: string }>(artesaos: T[]) {
  const reputacao = await avaliacaoService.reputacao(artesaos.map(a => a.id));
  return artesaos.map(a => ({ ...a, notaMedia: reputacao.get(a.id)?.notaMedia ?? 0, totalAvaliacoes: reputacao.get(a.id)?.totalAvaliacoes ?? 0 }));
}

export const artesaoService = {
  async listar() {
    return comReputacao(await usuarioRepository.listarArtesaos());
  },
  async buscar(id: string) {
    const artesao = await usuarioRepository.buscarArtesao(id);
    if (!artesao) throw new AppError(404, 'Artesão não encontrado');
    return (await comReputacao([artesao]))[0];
  },
};
