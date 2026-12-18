// Keep encrypted rows from the original installation untouched. Account IDs,
// sessions, trial counters and order history still use the shared database.
export function separateVault(db){
  return {
    prepare(sql){
      return db.prepare(sql.replace(/\b(FROM|INTO|UPDATE|TABLE IF NOT EXISTS)(\s+)(resume_library|resume_provider|authenticator)\b/gi,'$1$2$3_netlify_v2'));
    },
    batch:items=>db.batch(items)
  };
}
