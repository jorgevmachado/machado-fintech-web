export type TInstitution = {
  id: string;
  name: string;
  /** Código estável (`itau_unibanco`); a UI mostra entre parênteses. */
  name_code: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}
