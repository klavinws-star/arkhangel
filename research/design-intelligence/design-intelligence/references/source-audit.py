"""Check final recommendation source identities; never auto-approve."""
def inspect_source(registry, candidate, sources, derivations, identity, index):
    idx=index(registry)
    findings=[]
    for field,final_key,source_key in [('style','style_id','style'),('category','category','product'),('pattern','pattern','landing')]:
        final=identity(registry,idx,field,candidate.get(final_key))
        source=identity(registry,idx,field,sources.get(source_key))
        if not source.get('id'):
            findings.append({'field':field,'status':'source_unresolved','source':source})
        elif not final.get('id') or final.get('id')!=source.get('id'):
            derived=field=='pattern' and isinstance(derivations.get('pattern'),str) and bool(derivations['pattern'].strip())
            findings.append({'field':field,'status':'derived_review_required' if derived else 'unexplained_mismatch','final':final,'source':source,'derivation':derivations.get('pattern') if derived else None})
        elif final['status']!='active' or source['status']!='active':
            findings.append({'field':field,'status':'inactive_identity'})
    return {'status':'blocked' if findings else 'manual_review_required','findings':findings,'automatic_approval':False}
