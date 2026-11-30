import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Usuario, Endereco } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { usuarioRepository } from '../repositories/usuario.repository';
import { registerSchema, loginSchema } from '../validators/auth.schema';

export function usuarioPublico(usuario: Usuario & { enderecos?: Endereco[] }) {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil,
    cpf: usuario.cpf ?? '', telefone: usuario.telefone, regiaoProducao: usuario.regiaoProducao, biografia: usuario.biografia,
    enderecos: usuario.enderecos ?? [] };
}

function criarSessao(usuario: Usuario & { enderecos?: Endereco[] }) {
  // Só o id vai no token: o JWT é legível por quem o tiver, e o middleware busca perfil e nome no banco
  // a cada requisição, então copiar esses dados aqui só os exporia e os deixaria desatualizados.
  const token = jwt.sign({}, env.JWT_SECRET, {
    subject: usuario.id, expiresIn: '1h', algorithm: 'HS256',
    issuer: 'folcstore-backend', audience: 'folcstore',
  });
  return { token, usuario: usuarioPublico(usuario) };
}

export const authService = {
  async registrar(dados: z.infer<typeof registerSchema>) {
    if (await usuarioRepository.buscarPorEmail(dados.email)) {
      throw new AppError(409, 'E-mail já cadastrado');
    }
    const { senha, enderecos, ...perfil } = dados;
    const senhaHash = await bcrypt.hash(senha, 12);
    return criarSessao(await usuarioRepository.criar({ ...perfil, senhaHash, enderecos: { create: enderecos } }));
  },

  async entrar(dados: z.infer<typeof loginSchema>) {
    const usuario = await usuarioRepository.buscarPorEmail(dados.email);
    // bcrypt só considera 72 bytes: senhas maiores nunca foram aceitas no cadastro.
    const senhaPossivel = Buffer.byteLength(dados.senha, 'utf8') <= 72;
    if (!usuario || !senhaPossivel || !(await bcrypt.compare(dados.senha, usuario.senhaHash))) {
      throw new AppError(401, 'E-mail ou senha incorretos');
    }
    return criarSessao(usuario);
  },
};
