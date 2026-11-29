-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN "regiaoProducao" TEXT NOT NULL DEFAULT '',
ADD COLUMN "biografia" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "Avaliacao" (
    "id" TEXT NOT NULL,
    "itemPedidoId" TEXT NOT NULL,
    "compradorId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "idArtesao" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Avaliacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Avaliacao_itemPedidoId_key" ON "Avaliacao"("itemPedidoId");

-- CreateIndex
CREATE INDEX "Avaliacao_idArtesao_criadoEm_idx" ON "Avaliacao"("idArtesao", "criadoEm");

-- CreateIndex
CREATE INDEX "Avaliacao_produtoId_criadoEm_idx" ON "Avaliacao"("produtoId", "criadoEm");

-- AddForeignKey
ALTER TABLE "Avaliacao" ADD CONSTRAINT "Avaliacao_itemPedidoId_fkey" FOREIGN KEY ("itemPedidoId") REFERENCES "ItemPedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Avaliacao" ADD CONSTRAINT "Avaliacao_compradorId_fkey" FOREIGN KEY ("compradorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Avaliacao" ADD CONSTRAINT "Avaliacao_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
