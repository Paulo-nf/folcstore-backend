-- AlterTable
ALTER TABLE "ItemPedido" ADD COLUMN "situacaoEntrega" TEXT NOT NULL DEFAULT 'AGUARDANDO_ENVIO',
ADD COLUMN "codigoPostagem" TEXT,
ADD COLUMN "enviadoEm" TIMESTAMP(3),
ADD COLUMN "entregueEm" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ItemPedido_idArtesao_idx" ON "ItemPedido"("idArtesao");
