## Problem
Online platforms like WeBWorK are an important part of math courses, helping students practice and understand difficult concepts and test their understanding. However, WeBWorK's outdated user interface makes doing homework unappealing and not convenient. Students spend too much time dealing with strict syntax rules without seeing what they type, manually copying formulas into graphing calculators like Desmos, and clearing old answers just to practice a problem again. This missing functionality distracts students from actually learning the math.

---

## Solution
Our browser extension solves these issues by adding practical features directly into the WeBWorK interface. Crucially, it respects academic integrity by helping with visualization and practice without directly giving away answers:
* **Live Equation Preview:** Shows students a real-time visual preview of their equations as they type, helping them catch syntax errors instantly.
* **Graphing Integration:** Automatically translates equations as they type and displays interactive graphs right when students need them.
* **One-Click Answer Reset:** Provides an easy shortcut to clear previous answers instantly, allowing students to re-test and practice problems repeatedly without manual hassle.
* **Find Similar Questions:** Finds similar questions from the Textbook.
* **Question timer & Analysis:** Checks how long you spent on each question and shows general strengths and weaknesses.

![Graphing Integration Concept Photo](resources/graph_viewer_concept_photo.jpg)

Above is an example of what the equation viewer would look like. The user is able to click the "View Graph" button to 
display the graph in 2D or 3D, depending on the number of unique variables present. The graph display itself is movable 
by clicking and dragging the border. The graph can be closed by pressing the red X in the top left once the user is 
done. 

Within the graph, the user is able to move and pan the camera around the graph. The user is able to zoom in and out on 
graph, very similar to what movement is like in Desmos.
In the future, the graph viewer may include a feature where a point i.e. (5, 4, 2) can be inputted by the user to see if 
the graph contains it as the axis may be difficult to see, especially on 3D graphs.