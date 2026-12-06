export const DRAGON_REFERENCE_UUID='Compendium.karses-pf2e-automations.references.JournalEntry.DragonFormsRef01.JournalEntryPage.DragonTablePage1';
export function compactDragonDescription(html){
 return String(html??'').replace(/<table[\s\S]*?<\/table>/g,table=>table.includes('Dragon')&&table.includes('Tradition')?'<p>@UUID['+DRAGON_REFERENCE_UUID+']{Dragon forms reference table}</p>':table)
  .replace('dragon types listed below','dragon types in the linked reference table');
}
