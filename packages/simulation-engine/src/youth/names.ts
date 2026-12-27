interface NamePool {
  first: string[]
  last: string[]
}

const NAMES: Record<string, NamePool> = {
  BRA: {
    first: ['Lucas', 'Pedro', 'Gabriel', 'Mateus', 'João', 'Felipe', 'Rafael', 'Bruno', 'Thiago', 'Enzo', 'Kauã', 'Vitor', 'Igor', 'Caio', 'Davi', 'Luan', 'Arthur', 'Breno', 'Ryan', 'Yuri'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Costa', 'Pereira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Barbosa', 'Nascimento', 'Araújo', 'Teixeira', 'Moura', 'Cardoso', 'Batista'],
  },
  ARG: {
    first: ['Mateo', 'Tomás', 'Joaquín', 'Lautaro', 'Franco', 'Thiago', 'Valentín', 'Nicolás', 'Agustín', 'Facundo', 'Santiago', 'Ramiro', 'Bautista', 'Luciano', 'Ezequiel', 'Gonzalo'],
    last: ['González', 'Rodríguez', 'Fernández', 'López', 'Díaz', 'Pérez', 'Gómez', 'Romero', 'Sosa', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Aguirre', 'Giménez', 'Molina'],
  },
  ESP: {
    first: ['Hugo', 'Pablo', 'Álvaro', 'Sergio', 'Iker', 'Marcos', 'Adrián', 'Javier', 'Diego', 'Rubén', 'Unai', 'Jorge', 'Raúl', 'Mario', 'Izan', 'Aitor'],
    last: ['García', 'Martínez', 'Sánchez', 'Moreno', 'Jiménez', 'Ruiz', 'Hernández', 'Navarro', 'Torres', 'Domínguez', 'Ramos', 'Gil', 'Serrano', 'Molina', 'Ortega', 'Iglesias'],
  },
  ENG: {
    first: ['Harry', 'Jack', 'Oliver', 'Charlie', 'Alfie', 'Callum', 'Lewis', 'Tyler', 'Mason', 'Josh', 'Reece', 'Ethan', 'Ben', 'Jacob', 'Kieran', 'Nathan'],
    last: ['Smith', 'Jones', 'Taylor', 'Brown', 'Wilson', 'Johnson', 'Walker', 'Wright', 'Robinson', 'Thompson', 'Hughes', 'Edwards', 'Green', 'Hall', 'Clarke', 'Turner'],
  },
  ITA: {
    first: ['Lorenzo', 'Matteo', 'Alessandro', 'Francesco', 'Andrea', 'Riccardo', 'Tommaso', 'Davide', 'Simone', 'Federico', 'Nicolò', 'Giacomo', 'Filippo', 'Marco', 'Luca', 'Gabriele'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Conti', 'Gallo', 'Mancini', 'Lombardi', 'Barbieri', 'Fontana'],
  },
  GER: {
    first: ['Leon', 'Lukas', 'Finn', 'Jonas', 'Luis', 'Paul', 'Tim', 'Niklas', 'Felix', 'Max', 'Moritz', 'Jan', 'Tom', 'Julian', 'Erik', 'Philipp'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Neumann'],
  },
  FRA: {
    first: ['Hugo', 'Lucas', 'Théo', 'Enzo', 'Nathan', 'Mathis', 'Louis', 'Jules', 'Rayan', 'Maxime', 'Antoine', 'Clément', 'Ibrahim', 'Yanis', 'Axel', 'Noah'],
    last: ['Martin', 'Bernard', 'Dubois', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Laurent', 'Girard', 'Roux', 'Fournier', 'Mercier', 'Traoré', 'Diallo', 'Garnier', 'Faure'],
  },
}

export interface YouthOrigin {
  nationality: string
  names: NamePool
}

/** Names and nationality of who comes out of the academies of a country. */
export function getYouthOrigin(countryCode = 'BRA'): YouthOrigin {
  // The databases write the nationality of Brazilians with two letters
  if (countryCode === 'BRA') return { nationality: 'BR', names: NAMES['BRA']! }
  return { nationality: countryCode, names: NAMES[countryCode] ?? NAMES['BRA']! }
}
