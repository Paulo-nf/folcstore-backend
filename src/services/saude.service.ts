import { saudeRepository } from '../repositories/saude.repository';

export const saudeService = {
  async verificar() {
    await saudeRepository.consultarBanco();
    return { status: 'ok', banco: 'conectado' };
  },
};
