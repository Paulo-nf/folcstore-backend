-- CreateTable
CREATE TABLE "Avaliacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemPedidoId" TEXT NOT NULL,
    "compradorId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "idArtesao" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT NOT NULL,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Avaliacao_itemPedidoId_fkey" FOREIGN KEY ("itemPedidoId") REFERENCES "ItemPedido" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Avaliacao_compradorId_fkey" FOREIGN KEY ("compradorId") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Avaliacao_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Usuario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "perfil" TEXT NOT NULL DEFAULT 'COMPRADOR',
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cpf" TEXT,
    "telefone" TEXT NOT NULL DEFAULT '',
    "versaoCarrinho" INTEGER NOT NULL DEFAULT 0,
    "regiaoProducao" TEXT NOT NULL DEFAULT '',
    "biografia" TEXT NOT NULL DEFAULT ''
);
INSERT INTO "new_Usuario" ("cpf", "criadoEm", "email", "id", "nome", "perfil", "senhaHash", "telefone", "versaoCarrinho") SELECT "cpf", "criadoEm", "email", "id", "nome", "perfil", "senhaHash", "telefone", "versaoCarrinho" FROM "Usuario";
DROP TABLE "Usuario";
ALTER TABLE "new_Usuario" RENAME TO "Usuario";
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");
CREATE UNIQUE INDEX "Usuario_cpf_key" ON "Usuario"("cpf");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Avaliacao_itemPedidoId_key" ON "Avaliacao"("itemPedidoId");

-- CreateIndex
CREATE INDEX "Avaliacao_idArtesao_criadoEm_idx" ON "Avaliacao"("idArtesao", "criadoEm");

-- CreateIndex
CREATE INDEX "Avaliacao_produtoId_criadoEm_idx" ON "Avaliacao"("produtoId", "criadoEm");
