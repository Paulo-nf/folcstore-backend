import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

// Dados públicos do artesão: nunca e-mail, CPF ou telefone.
const perfilPublico = { id: true, nome: true, regiaoProducao: true, biografia: true } as const;

export const usuarioRepository = {
  buscarPorEmail: (email: string) => prisma.usuario.findUnique({ where: { email }, include: { enderecos: true } }),
  buscarPorId: (id: string) => prisma.usuario.findUnique({ where: { id }, include: { enderecos: true } }),
  criar: (data: Prisma.UsuarioCreateInput) => prisma.usuario.create({ data, include: { enderecos: true } }),
  listarArtesaos: () => prisma.usuario.findMany({ where: { perfil: 'ARTESAO' }, select: perfilPublico, orderBy: { nome: 'asc' } }),
  buscarArtesao: (id: string) => prisma.usuario.findFirst({ where: { id, perfil: 'ARTESAO' }, select: perfilPublico }),
};
