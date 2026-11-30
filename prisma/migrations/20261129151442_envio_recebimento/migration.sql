-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ItemPedido" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pedidoId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "precoUnitarioCentavos" INTEGER NOT NULL,
    "tituloProduto" TEXT NOT NULL DEFAULT '',
    "idArtesao" TEXT NOT NULL DEFAULT '',
    "situacaoEntrega" TEXT NOT NULL DEFAULT 'AGUARDANDO_ENVIO',
    "codigoPostagem" TEXT,
    "enviadoEm" DATETIME,
    "entregueEm" DATETIME,
    CONSTRAINT "ItemPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ItemPedido_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ItemPedido" ("id", "idArtesao", "pedidoId", "precoUnitarioCentavos", "produtoId", "quantidade", "tituloProduto") SELECT "id", "idArtesao", "pedidoId", "precoUnitarioCentavos", "produtoId", "quantidade", "tituloProduto" FROM "ItemPedido";
DROP TABLE "ItemPedido";
ALTER TABLE "new_ItemPedido" RENAME TO "ItemPedido";
CREATE INDEX "ItemPedido_idArtesao_idx" ON "ItemPedido"("idArtesao");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
