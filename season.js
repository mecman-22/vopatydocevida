// Liga o tema de fim de ano de 1º de dezembro a 6 de janeiro. Roda no <head> para não piscar o tema errado.
(function(){var d=new Date(),m=d.getMonth(),festa=m===11||(m===0&&d.getDate()<=6);document.documentElement.classList.toggle("festa",festa)})();
