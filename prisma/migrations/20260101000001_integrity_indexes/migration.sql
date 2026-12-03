-- Garde-fous d'intégrité au niveau base (non exprimables dans schema.prisma).
-- Un étudiant ne peut avoir qu'un prêt actif par livre.
CREATE UNIQUE INDEX "Loan_one_active_per_user_book" ON "Loan"("userId", "bookId") WHERE "returnedAt" IS NULL;
-- Un exemplaire ne peut avoir qu'un prêt actif.
CREATE UNIQUE INDEX "Loan_one_active_per_copy" ON "Loan"("copyId") WHERE "returnedAt" IS NULL;
-- Une seule réservation active par (étudiant, livre) et par exemplaire.
CREATE UNIQUE INDEX "Reservation_one_active_per_user_book" ON "Reservation"("userId", "bookId") WHERE "status" = 'ACTIVE';
CREATE UNIQUE INDEX "Reservation_one_active_per_copy" ON "Reservation"("copyId") WHERE "status" = 'ACTIVE';
