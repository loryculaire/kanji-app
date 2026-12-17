import './screens.css';

/** Mode d'emploi pour qui découvre l'app. Les mêmes explications, en court, sont dans les bulles « ? ». */
export function Help({ newPerDay }: { newPerDay: number }) {
  return (
    <main className="screen">
      <h1>Comment ça marche</h1>

      <section className="sec">
        <h2>En trois gestes</h2>
        <ol>
          <li>
            <b>Crée une sélection</b> : coche les kanji que tu veux apprendre (par niveau JLPT ou leçon par leçon d’un
            manuel) et donne-lui un nom.
          </li>
          <li>
            <b>Lance une séance</b> : touche la sélection, choisis un exercice, puis « Commencer ».
          </li>
          <li>
            <b>Note chaque carte</b> : l’app s’en sert pour décider quand te la remontrer.
          </li>
        </ol>
        <p className="note">Quelques minutes chaque jour valent mieux qu’une longue séance par semaine.</p>
      </section>

      <section className="sec">
        <h2>Les sélections</h2>
        <p>
          Une sélection est une liste de kanji à toi : « Cours du lundi », « Leçons 1 à 5 »… Tu peux en créer autant que
          tu veux et les modifier à tout moment. La ligne « Tout » réunit les kanji de toutes tes sélections.
        </p>
        <p>
          Tu choisis des kanji, et l’app ajoute d’elle-même les <b>mots</b> qui s’écrivent uniquement avec des kanji de
          la sélection. Un mot n’est proposé qu’une fois tous ses kanji déjà vus : commence par l’exercice « Lecture »
          ou « Tous mélangés ».
        </p>
        <p>
          Dans la liste des kanji, glisse le doigt sur les cases pour en cocher plusieurs d’un coup. La couleur d’une
          case indique où tu en es : <b>jamais vu</b>, <b>apprentissage</b> (déjà vu, pas encore solide) ou{' '}
          <b>acquis</b> (revu avec succès, prochain passage dans trois semaines ou plus). Le petit nombre « ×N » compte
          tes réponses sur ce kanji et ses mots.
        </p>
      </section>

      <section className="sec">
        <h2>Les exercices</h2>
        <ul>
          <li>
            <b>Lecture</b> : tu vois un kanji ou un mot, tu cherches de tête son sens et sa lecture, puis tu regardes la
            réponse.
          </li>
          <li>
            <b>Rappel</b> : tu vois le sens en français, tu cherches le mot japonais.
          </li>
          <li>
            <b>Écriture</b> : tu vois le sens et les lectures d’un kanji, tu le traces au doigt.
          </li>
          <li>
            <b>Kanji → kana</b> : tu tapes la lecture avec le clavier japonais ; l’app corrige.
          </li>
          <li>
            <b>Kana → kanji</b> : tu vois la lecture d’un mot, tu traces ses kanji.
          </li>
          <li>
            <b>Tous mélangés</b> : un peu de tout, dans le désordre.
          </li>
        </ul>
        <p className="note">
          Un exercice marqué « vide » n’a aucune carte pour cette sélection (par exemple « Rappel » quand elle ne
          contient encore aucun mot).
        </p>
      </section>

      <section className="sec">
        <h2>Le calendrier : « dues » et « nouv. »</h2>
        <p>
          L’app fonctionne par répétition espacée : une carte bien sue revient de plus en plus tard, une carte ratée
          revient vite.
        </p>
        <ul>
          <li>
            <b>dues</b> : cartes déjà vues qu’il est temps de revoir aujourd’hui.
          </li>
          <li>
            <b>nouv.</b> : cartes jamais vues, proposées aujourd’hui. Il y en a au plus {newPerDay} par jour (réglage «
            Nouvelles cartes par jour ») pour ne pas te noyer sous les révisions des jours suivants.
          </li>
        </ul>
        <p>La journée change à 4 h du matin : réviser après minuit compte encore pour la veille.</p>
      </section>

      <section className="sec">
        <h2>Les notes</h2>
        <p>Après avoir vu la réponse, tu te notes toi-même, honnêtement :</p>
        <ul>
          <li>
            <b>À revoir</b> : je ne savais pas. La carte revient très vite.
          </li>
          <li>
            <b>Difficile</b> : trouvé, mais avec peine.
          </li>
          <li>
            <b>Correct</b> : trouvé normalement. C’est la note habituelle.
          </li>
          <li>
            <b>Facile</b> : trouvé tout de suite.
          </li>
        </ul>
        <p>
          Sous chaque bouton, l’app indique dans combien de temps la carte reviendra si tu choisis cette note (minutes,
          jours, mois).
        </p>
      </section>

      <section className="sec">
        <h2>« Commencer » ou « Réviser quand même »</h2>
        <p>
          <b>Commencer</b> suit le calendrier : les cartes dues et les nouvelles du jour. Quand il n’y a plus rien à
          faire, <b>Réviser quand même</b> lance un entraînement libre sur toutes les cartes de la sélection : tes notes
          n’y changent pas le calendrier.
        </p>
      </section>

      <section className="sec">
        <h2>Tracer un kanji</h2>
        <p>
          Trace les traits dans l’ordre et dans le bon sens, comme sur le papier. Deux façons de faire, à choisir dans
          les réglages : la <b>correction en direct</b> (chaque trait est validé ou refusé au fur et à mesure) ou le{' '}
          <b>tracé libre</b> (tu écris tout le kanji, puis tu compares avec le modèle).
        </p>
      </section>

      <section className="sec">
        <h2>Tes données</h2>
        <p>
          Tout reste sur ton appareil : pas de compte, pas de serveur, et l’app marche sans réseau. En contrepartie,
          rien n’est sauvegardé ailleurs : pense à exporter une sauvegarde de temps en temps (écran Sauvegarde), surtout
          avant de changer de téléphone.
        </p>
        <p>
          Ajoute l’app à l’écran d’accueil de ton téléphone pour l’ouvrir comme une vraie application : les étapes sont
          dans les Réglages.
        </p>
        <p className="note">
          Personne d’autre ne voit tes sélections ni ta progression. Seuls l’app elle-même et son contenu (kanji, mots,
          traductions) sont les mêmes pour tout le monde.
        </p>
      </section>

      <section className="sec">
        <h2>Sauvegarder et restaurer</h2>
        <p>
          « Sauvegarder » crée un fichier avec tes sélections, l’état de chaque carte, l’historique de tes réponses et
          tes réglages. Il ne contient ni l’app ni les kanji : seulement ce qui est à toi.
        </p>
        <ul>
          <li>
            <b>Quand sauvegarder</b> : de temps en temps, et surtout avant de changer de téléphone, d’effacer les
            données du navigateur ou d’installer l’app sur l’écran d’accueil d’un iPhone (elle y a un stockage séparé de
            Safari).
          </li>
          <li>
            <b>Restaurer remplace tout</b> : tu reviens à l’état du jour de la sauvegarde. Ce que tu as fait depuis est
            effacé, les deux ne sont pas fusionnés.
          </li>
          <li>
            <b>Après une mise à jour de l’app</b> : une ancienne sauvegarde se recharge sans problème, et une mise à
            jour seule n’efface rien. Si l’écriture ou la lecture d’un mot a été corrigée entre-temps, ce mot repart
            comme nouveau ; les kanji et les autres mots gardent leur progression.
          </li>
          <li>
            <b>D’un appareil à l’autre</b> : rien ne se synchronise tout seul. Sauvegarde sur l’un, restaure sur
            l’autre. Le choix clair ou sombre, la police des kanji et le style de tracé ne sont pas dans le fichier :
            ils sont à refaire.
          </li>
          <li>
            <b>Ce fichier est personnel</b> : quelqu’un qui le restaure chez lui récupère tes sélections et ta
            progression.
          </li>
        </ul>
      </section>

      <p className="home-links">
        <a href="#reglages">Réglages</a> · <a href="#sauvegarde">Sauvegarde</a>
      </p>
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
